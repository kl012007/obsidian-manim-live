class Enum:
    pass

class IntEnum(Enum):
    pass

class StrEnum(Enum):
    pass

class Flag(Enum):
    pass

class IntFlag(IntEnum):
    pass

class _Auto:
    def __init__(self):
        self.__wan_auto__ = True

def auto():
    return _Auto()

def unique(cls):
    return cls
