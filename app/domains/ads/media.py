"""Website Advertisements module — image/video validation, storage, public serving.

Security model (owner decisions #11/#12):
- JPEG / PNG / WebP only; SVG and everything else rejected.
- Extension AND magic bytes must agree (stricter than the portal norm,
  matching the hostel module policy).
- The image must decode with Pillow; dimensions are read from the header and
  checked BEFORE full pixel decode, so oversized/decompression-bomb files are
  rejected without allocating their pixel buffers. The global
  PIL.Image.MAX_IMAGE_PIXELS is deliberately untouched (the OCR pipeline in
  server.py rasterizes large PDFs and must keep its own limits).
- Stored names are generated (ad id + timestamp + random hex); user input
  never reaches the filesystem path. Only generated basenames go in the DB.
- Replacement is additive: the new file is written and validated first, the
  DB column updated after; the previous file is never deleted (v1 retention).

Popup video (2026-12-14):
- MP4 or WebM only, max core.MAX_VIDEO_BYTES. Extension AND container
  signature must agree (MP4 'ftyp' box at offset 4; WebM EBML header with a
  'webm' doctype). QuickTime .mov is refused with an "export as MP4" message —
  Firefox and many Android browsers cannot play it.
- Codecs are not decoded server-side (no ffmpeg on the host). An H.265/HEVC
  file — the iPhone default — is accepted with a warning, because the popup
  falls back to its image in browsers that cannot play it.
- Uploads are parsed with extract_video_upload(), a byte-exact, offset-based
  reader: the shared server.py helper strips every trailing CR/LF (corrupting
  files that end in one) and splits the body into full copies, which is
  wasteful at video sizes.
- Served with HTTP Range support (parse_range); Safari and iOS refuse to play
  video from a server that cannot answer a byte-range request.
"""
import io
import re
import secrets
from datetime import datetime, timezone

from . import core

ALLOWED_IMAGE_EXTENSIONS = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
}

ALLOWED_VIDEO_EXTENSIONS = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
}

ALLOWED_MEDIA_EXTENSIONS = {**ALLOWED_IMAGE_EXTENSIONS, **ALLOWED_VIDEO_EXTENSIONS}

_STORED_NAME_RE = re.compile(r'^[A-Za-z0-9._-]{1,160}$')


def _sniff_image_mime(raw):
    if raw[:3] == b'\xff\xd8\xff':
        return 'image/jpeg'
    if raw[:8] == b'\x89PNG\r\n\x1a\n':
        return 'image/png'
    if len(raw) >= 12 and raw[:4] == b'RIFF' and raw[8:12] == b'WEBP':
        return 'image/webp'
    return ''


def validate_image(original_name, raw):
    """Full upload validation. Returns (ext, error) — ext like '.png' on success."""
    if not raw:
        return '', 'No file received.'
    if len(raw) > core.MAX_IMAGE_BYTES:
        return '', f'Image too large (max {core.MAX_IMAGE_BYTES // (1024 * 1024)} MB).'
    name = (original_name or '').lower().strip()
    ext = name[name.rfind('.'):] if '.' in name else ''
    if ext == '.svg' or name.endswith('.svgz'):
        return '', 'SVG images are not accepted. Upload JPEG, PNG or WebP.'
    expected_mime = ALLOWED_IMAGE_EXTENSIONS.get(ext, '')
    if not expected_mime:
        return '', 'Only JPEG, PNG or WebP images are allowed.'
    sniffed = _sniff_image_mime(raw)
    if sniffed != expected_mime:
        return '', 'File content does not match its extension. Upload the original image file.'

    try:
        from PIL import Image
    except Exception:
        return '', 'Image validation is unavailable on this server (Pillow missing). Upload rejected.'

    try:
        # Header-only open: dimensions are available without decoding pixels.
        probe = Image.open(io.BytesIO(raw))
        width, height = probe.size
    except Exception:
        return '', 'The file could not be read as a valid image.'
    if width <= 0 or height <= 0:
        return '', 'The file could not be read as a valid image.'
    if width * height > core.MAX_IMAGE_PIXELS:
        return '', 'Image has too many pixels (decompression protection).'
    if width > core.MAX_IMAGE_DIMENSION or height > core.MAX_IMAGE_DIMENSION:
        return '', f'Image dimensions too large (max {core.MAX_IMAGE_DIMENSION}px per side).'
    if width < core.MIN_IMAGE_WIDTH:
        return '', f'Image is too small (minimum width {core.MIN_IMAGE_WIDTH}px).'
    try:
        # Full decode only after the size checks above.
        verify_img = Image.open(io.BytesIO(raw))
        verify_img.load()
    except Exception:
        return '', 'The image is corrupted and could not be decoded.'
    return ext, None


def _sniff_video_mime(raw):
    """Container signature -> mime, '' when unrecognised, 'quicktime' for .mov."""
    if len(raw) >= 12 and raw[4:8] == b'ftyp':
        if raw[8:12] == b'qt  ':
            return 'quicktime'
        return 'video/mp4'
    if raw[:4] == b'\x1a\x45\xdf\xa3' and b'webm' in raw[:64]:
        return 'video/webm'
    return ''


def _video_warning(raw, mime):
    """Best-effort playback-compatibility warning (never blocks the upload).

    Looks for the sample-entry fourcc in the MP4: an H.264 file carries
    'avc1'; an HEVC file 'hvc1'/'hev1' and no 'avc1'. A coincidental match
    inside media data can only add or suppress a warning, never reject.
    """
    if mime != 'video/mp4':
        return ''
    if b'avc1' in raw:
        return ''
    if b'hvc1' in raw or b'hev1' in raw:
        return ('This video uses H.265/HEVC, which some browsers (for example '
                'Firefox and older Android phones) cannot play; they will see the '
                'popup image instead. For the widest support, export the video as '
                'MP4 with H.264.')
    return ''


def validate_video(original_name, raw):
    """Full upload validation. Returns (ext, warning, error)."""
    if not raw:
        return '', '', 'No file received.'
    if len(raw) > core.MAX_VIDEO_BYTES:
        return '', '', (f'Video too large (max {core.MAX_VIDEO_BYTES // (1024 * 1024)} MB). '
                        'Shorten it or export it at 720p and upload again.')
    name = (original_name or '').lower().strip()
    ext = name[name.rfind('.'):] if '.' in name else ''
    if ext in ('.mov', '.qt'):
        return '', '', ('QuickTime (.mov) videos do not play in every browser. '
                        'Export or convert the video to MP4 and upload again.')
    expected_mime = ALLOWED_VIDEO_EXTENSIONS.get(ext, '')
    if not expected_mime:
        return '', '', 'Only MP4 or WebM videos are allowed.'
    sniffed = _sniff_video_mime(raw)
    if sniffed == 'quicktime':
        return '', '', ('This file is a QuickTime movie renamed to .mp4. '
                        'Export or convert it to MP4 and upload again.')
    if sniffed != expected_mime:
        return '', '', 'File content does not match its extension. Upload the original video file.'
    return ext, _video_warning(raw, sniffed), None


def _multipart_boundary(content_type):
    if 'multipart/form-data' not in (content_type or '') or 'boundary=' not in content_type:
        return b''
    boundary = content_type.split('boundary=', 1)[1].split(';', 1)[0].strip()
    if len(boundary) >= 2 and boundary[0] == '"' and boundary[-1] == '"':
        boundary = boundary[1:-1]
    return boundary.encode('latin-1', errors='ignore')


def iter_multipart_parts(body, content_type):
    """Yield (field_name, filename_or_None, start, end) offsets into body.

    Offset-based so a large upload is never copied part by part; callers slice
    only the part they need. Each part's content ends exactly where the
    CRLF + delimiter of the next boundary begins (RFC 7578), so file bytes are
    returned byte-exact — including any trailing CR/LF of their own.
    """
    boundary = _multipart_boundary(content_type)
    if not body or not boundary:
        return
    delim = b'--' + boundary
    pos = body.find(delim)
    while pos >= 0:
        head_start = pos + len(delim)
        if body[head_start:head_start + 2] == b'--':
            return  # closing delimiter
        head_end = body.find(b'\r\n\r\n', head_start)
        if head_end < 0:
            return
        content_start = head_end + 4
        next_delim = body.find(b'\r\n' + delim, content_start)
        if next_delim < 0:
            return
        head = body[head_start:head_end].decode('latin-1', errors='replace')
        name_match = re.search(r'name="([^"]*)"', head)
        file_match = re.search(r'filename="([^"]*)"', head)
        if name_match:
            yield (name_match.group(1),
                   file_match.group(1) if file_match else None,
                   content_start, next_delim)
        pos = next_delim + 2


def extract_video_upload(body, content_type, file_fields=('file', 'video'), text_fields=()):
    """Returns (filename, raw_bytes, {text_field: value}); filename None when absent."""
    filename, raw, values = None, None, {}
    for name, fname, start, end in iter_multipart_parts(body, content_type):
        if fname is not None:
            if filename is None and name in file_fields:
                filename, raw = (fname or 'upload'), body[start:end]
        elif name in text_fields and end - start <= 200:
            values[name] = body[start:end].decode('utf-8', errors='replace').strip()
    return filename, raw, values


def parse_range(header, size):
    """Parse a single 'bytes=' Range header against a file of `size` bytes.

    Returns (start, end_inclusive) for a satisfiable range, None to serve the
    whole file (header absent, malformed, or multi-range — RFC 9110 allows a
    server to ignore Range), or 'unsatisfiable' for a 416.
    """
    value = str(header or '').strip()
    if not value.lower().startswith('bytes=') or size <= 0:
        return None
    spec = value[6:].strip()
    if ',' in spec or '-' not in spec:
        return None
    first, _, last = spec.partition('-')
    first, last = first.strip(), last.strip()
    try:
        if first == '':
            if not last:
                return None
            suffix = int(last)
            if suffix <= 0:
                return 'unsatisfiable'
            return max(0, size - suffix), size - 1
        start = int(first)
        end = int(last) if last else size - 1
    except ValueError:
        return None
    if start >= size:
        return 'unsatisfiable'
    if start < 0 or end < start:
        return None
    return start, min(end, size - 1)


def store_image(ad_id, slot, raw, ext):
    """Write bytes under a generated safe name; return the stored basename."""
    core.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')
    stored = f'ad{int(ad_id)}_{slot}_{stamp}_{secrets.token_hex(6)}{ext}'
    (core.UPLOAD_DIR / stored).write_bytes(raw)
    return stored


def resolve_media(stored_name):
    """Resolve a public /ads/media/<name> request. Returns (path, mime) or (None, None).

    The name must match the strict generated-name allowlist (defence in depth
    against traversal) and exist inside UPLOAD_DIR.
    """
    name = str(stored_name or '')
    if not _STORED_NAME_RE.match(name) or '..' in name:
        return None, None
    ext = name[name.rfind('.'):].lower() if '.' in name else ''
    mime = ALLOWED_MEDIA_EXTENSIONS.get(ext)
    if not mime:
        return None, None
    target = (core.UPLOAD_DIR / name).resolve()
    try:
        upload_root = core.UPLOAD_DIR.resolve()
    except Exception:
        return None, None
    if upload_root not in target.parents:
        return None, None
    if not target.is_file():
        return None, None
    return target, mime
