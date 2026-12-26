def dataclass(cls=None, **kwargs):
    if cls is None:
        return lambda c: c
    return cls

def field(**kwargs):
    if "default_factory" in kwargs:
        return kwargs["default_factory"]()
    return kwargs.get("default")

def fields(obj):
    return v'(obj.__wan_fields__ || obj.constructor.__wan_fields__).map(function (f) { return {name: f[0]}; })'

def is_dataclass(obj):
    return v'!!(obj.__wan_fields__ || obj.constructor.__wan_fields__)'

def asdict(obj):
    return {f.name: getattr(obj, f.name) for f in fields(obj)}

def replace(obj, **changes):
    new = __wan_new(type(obj))
    v'Object.assign(new_modified, obj, __wan_merge(changes))'
    return new
