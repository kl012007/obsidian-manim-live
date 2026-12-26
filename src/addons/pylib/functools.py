def partial(f, *args, **kwargs):
    def run(*more, **extra):
        return __wan_call(f, [*args, *more], kwargs, extra)
    return run

def reduce(f, items, initial=None):
    items = list(items)
    start = 0
    if initial is None:
        initial = items[0]
        start = 1
    for item in items[start:]:
        initial = f(initial, item)
    return initial

def wraps(original):
    return lambda f: f

def lru_cache(maxsize=128, typed=False):
    if callable(maxsize):
        return maxsize
    return lambda f: f

def cache(f):
    return f

def cached_property(f):
    return f

def total_ordering(cls):
    return cls
