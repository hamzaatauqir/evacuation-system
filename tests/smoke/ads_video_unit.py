#!/usr/bin/env python3
"""Pure unit gates for the popup-video helpers in app/domains/ads/media.py.

No server, no DB, stdlib only. Covers the byte-exact multipart reader, video
validation (signature + extension + size + codec warning) and the Range
header parser that Safari/iOS playback depends on.

Usage: python3 tests/smoke/ads_video_unit.py
"""
from __future__ import annotations

import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app.domains.ads import core, media  # noqa: E402

FAILURES = []
PASSES = 0


def check(name, ok, detail=''):
    global PASSES
    if ok:
        PASSES += 1
        print(f'  PASS  {name}')
    else:
        FAILURES.append(name)
        print(f'  FAIL  {name} {detail}')


def mp4(brand=b'isom', codec=b'avc1', pad=512):
    return (struct.pack('>I', 24) + b'ftyp' + brand + b'\x00\x00\x02\x00isommp41'
            + b'\x00\x00\x00\x10stsd' + codec + b'\x00' * pad)


WEBM = b'\x1a\x45\xdf\xa3\x9f\x42\x82\x84webm' + b'\x00' * 256


def multipart(boundary, parts):
    out = b''
    for name, filename, data in parts:
        disp = f'form-data; name="{name}"' + (f'; filename="{filename}"' if filename is not None else '')
        out += f'--{boundary}\r\nContent-Disposition: {disp}\r\n\r\n'.encode() + data + b'\r\n'
    return out + f'--{boundary}--\r\n'.encode()


def main():
    print('— Multipart reader (byte-exact) —')
    payload = mp4() + b'\r\n\r\n'  # file content that itself ends in CRLFs
    boundary = 'XyZ123'
    body = multipart(boundary, [('ad_id', None, b'42'), ('file', 'clip.mp4', payload)])
    ctype = f'multipart/form-data; boundary={boundary}'
    name, raw, fields = media.extract_video_upload(body, ctype, text_fields=('ad_id',))
    check('filename extracted', name == 'clip.mp4', repr(name))
    check('file bytes byte-exact incl. trailing CRLFs', raw == payload, f'({len(raw or b"")} vs {len(payload)})')
    check('text field extracted', fields.get('ad_id') == '42', repr(fields))

    body = multipart(boundary, [('file', 'clip.mp4', payload), ('ad_id', None, b'7')])
    _, raw, fields = media.extract_video_upload(body, ctype, text_fields=('ad_id',))
    check('field order independent', raw == payload and fields.get('ad_id') == '7')

    quoted = f'multipart/form-data; boundary="{boundary}"'
    _, raw, _ = media.extract_video_upload(body, quoted)
    check('quoted boundary accepted', raw == payload)

    # Boundary-like text inside the file must not end the part early.
    tricky = b'abc\r\n--XyZ12 not the boundary\r\n' + payload
    body = multipart(boundary, [('file', 'clip.mp4', tricky)])
    _, raw, _ = media.extract_video_upload(body, ctype)
    check('near-boundary bytes inside file preserved', raw == tricky)

    name, raw, _ = media.extract_video_upload(b'', ctype)
    check('empty body -> no file', name is None and raw is None)
    name, _, _ = media.extract_video_upload(body, 'application/json')
    check('non-multipart -> no file', name is None)
    body = multipart(boundary, [('file', None, b'just text')])
    name, _, _ = media.extract_video_upload(body, ctype)
    check('text part named file is not a file', name is None)

    print('— Video validation —')
    ext, warn, err = media.validate_video('Clip.MP4', mp4())
    check('H.264 MP4 accepted, no warning', ext == '.mp4' and not warn and err is None, f'{ext} {warn} {err}')
    ext, warn, err = media.validate_video('clip.webm', WEBM)
    check('WebM accepted', ext == '.webm' and err is None, str(err))
    ext, warn, err = media.validate_video('clip.mp4', mp4(codec=b'hvc1'))
    check('HEVC accepted with warning', err is None and 'HEVC' in warn, f'{warn} {err}')
    ext, warn, err = media.validate_video('clip.mp4', mp4(codec=b'hev1'))
    check('hev1 also warned', err is None and 'HEVC' in warn)
    _, _, err = media.validate_video('clip.mov', mp4(brand=b'qt  '))
    check('.mov rejected with export advice', err and 'MP4' in err, str(err))
    _, _, err = media.validate_video('clip.mp4', mp4(brand=b'qt  '))
    check('QuickTime renamed .mp4 rejected', err and 'QuickTime' in err, str(err))
    _, _, err = media.validate_video('clip.mp4', WEBM)
    check('WebM bytes as .mp4 rejected', bool(err))
    _, _, err = media.validate_video('clip.webm', mp4())
    check('MP4 bytes as .webm rejected', bool(err))
    _, _, err = media.validate_video('clip.mp4', b'\x00' * 100)
    check('garbage rejected', bool(err))
    _, _, err = media.validate_video('clip.avi', mp4())
    check('unsupported extension rejected', bool(err))
    _, _, err = media.validate_video('noext', mp4())
    check('missing extension rejected', bool(err))
    _, _, err = media.validate_video('clip.mp4', b'')
    check('empty rejected', bool(err))
    big = mp4(pad=core.MAX_VIDEO_BYTES)
    _, _, err = media.validate_video('clip.mp4', big)
    check('oversize rejected', err and 'too large' in err, str(err))

    print('— Stored-name resolution —')
    check('mp4 name passes allowlist mime map', media.ALLOWED_MEDIA_EXTENSIONS.get('.mp4') == 'video/mp4')
    target, mime = media.resolve_media('../etc/passwd.mp4')
    check('traversal refused', target is None)
    target, mime = media.resolve_media('ad1_x.mov')
    check('.mov never served', target is None)

    print('— Range parsing —')
    size = 1000
    cases = [
        (None, None),
        ('', None),
        ('bytes=0-1', (0, 1)),
        ('bytes=0-', (0, 999)),
        ('bytes=500-', (500, 999)),
        ('bytes=990-5000', (990, 999)),
        ('bytes=-100', (900, 999)),
        ('bytes=-5000', (0, 999)),
        ('bytes=999-999', (999, 999)),
        ('bytes=1000-', 'unsatisfiable'),
        ('bytes=-0', 'unsatisfiable'),
        ('bytes=5-2', None),
        ('bytes=0-1,5-6', None),
        ('items=0-1', None),
        ('bytes=abc-', None),
        ('bytes=-', None),
        ('BYTES=0-9', (0, 9)),
    ]
    for header, expected in cases:
        got = media.parse_range(header, size)
        check(f'Range {header!r} -> {expected!r}', got == expected, f'(got {got!r})')
    check('zero-length file ignores Range', media.parse_range('bytes=0-1', 0) is None)

    print(f'\nPassed: {PASSES}  Failed: {len(FAILURES)}')
    if FAILURES:
        for name in FAILURES:
            print(f'  - {name}')
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
