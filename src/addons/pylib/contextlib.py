class _Context:
    def __init__(self, gen):
        self.gen = gen

    def __enter__(self):
        return v'this.gen.next().value'

    def __exit__(self, *args):
        v'this.gen.next()'
        return False

def contextmanager(f):
    def run(*args, **kwargs):
        return _Context(__wan_call(f, args, kwargs))
    return run

def suppress(*kinds):
    return _Suppress()

class _Suppress:
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return True
