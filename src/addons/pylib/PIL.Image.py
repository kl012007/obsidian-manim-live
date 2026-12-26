import numpy as np

NEAREST = 0
LANCZOS = 1
BILINEAR = 2
BICUBIC = 3

class Resampling:
    NEAREST = 0
    LANCZOS = 1
    BILINEAR = 2
    BICUBIC = 3

class Image:
    """Pixels are kept as RGBA; `mode` says which of them matter."""

    def __init__(self, picture):
        self.picture = picture
        self.mode = v'picture.mode'
        self.width = v'picture.width'
        self.height = v'picture.height'
        self.size = (self.width, self.height)

    def convert(self, mode, **kwargs):
        return Image(v'__wan_picture.convert(self.picture, mode)')

    def resize(self, size, resample=None, **kwargs):
        return Image(v'__wan_picture.resize(self.picture, size[0], size[1], resample === 0)')

    def crop(self, box):
        return Image(v'__wan_picture.crop(self.picture, box)')

    def copy(self):
        return Image(self.picture)

    def getpixel(self, at):
        return v'__wan_picture.array(self.picture)'[at[1], at[0]]

    def __array__(self):
        return v'__wan_picture.array(self.picture)'

def open(path, mode="r"):
    return Image(v'__wan_picture.open(path)')

def fromarray(array, mode=None):
    return Image(v'__wan_picture.from(array, mode)')
