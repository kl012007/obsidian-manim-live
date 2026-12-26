class Path:
    def __init__(self, *parts):
        self._path = "/".join([str(p) for p in parts])
        self.name = self._path.split("/")[-1]

    @property
    def parent(self):
        return Path("/".join(self._path.split("/")[:-1]))

    @staticmethod
    def home():
        return Path("/")

    @staticmethod
    def cwd():
        return Path("/")

    def __truediv__(self, other):
        return Path(self._path, other)

    def joinpath(self, *parts):
        return Path(self._path, *parts)

    def expanduser(self):
        return self

    def resolve(self):
        return self

    def exists(self):
        return False

    def is_file(self):
        return False

    def is_dir(self):
        return False

    def __str__(self):
        return self._path

PurePath = Path
