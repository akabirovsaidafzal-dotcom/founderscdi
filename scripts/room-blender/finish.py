"""Fade the renders into the page colour at the top and write public/room/*.webp."""
import numpy as np
from PIL import Image
for n, w, a, b in (('room-day', 2400, .10, .36), ('room-night', 2400, .10, .36), ('room-tall-day', 1080, .18, .56), ('room-tall-night', 1080, .18, .56)):
    im = np.asarray(Image.open(f'.data/{n}.png').convert('RGB')).astype('float32'); h = im.shape[0]; t = np.clip((np.arange(h) / h - a) / (b - a), 0, 1); t = (t * t * (3 - 2 * t))[:, None, None]
    im = 255 * (im / 255) ** .84 if 'day' in n else im  # a brighter, airier day
    g = (im @ np.array([.3, .59, .11], 'float32'))[..., None]; im = g + (im - g) * np.clip(t * 1.25 - .25, 0, 1)  # colours leave first, so red never fades through pink
    page = 255. if 'day' in n else 13.; o = page + (im - page) * t + (np.random.default_rng(1).random(im.shape) - .5) * (t < 1)
    o = Image.fromarray(o.round().clip(0, 255).astype('uint8')); o = o.resize((w, round(w * o.height / o.width)), Image.LANCZOS); o.save(f'public/room/{n}.webp', quality=80, method=6); print(n, o.size)
