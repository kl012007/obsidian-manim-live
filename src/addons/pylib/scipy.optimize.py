class OptimizeResult:
    def __init__(self, x, fun, success):
        self.x = x
        self.fun = fun
        self.success = success
        v'this.get = function (k) { return this[k]; }'

def _bind(f, args):
    if args is None:
        return f
    extra = list(args) if isinstance(args, (list, tuple)) else [args]
    return lambda x: f(x, *extra)

def fsolve(f, x0, args=None, **kwargs):
    r = v'__wan_solve(_bind(f, args), x0)'
    return __wan_arr(r.x)

def root(f, x0, args=None, **kwargs):
    r = v'__wan_solve(_bind(f, args), x0)'
    return OptimizeResult(__wan_arr(r.x), __wan_arr(r.f), r.ok)

def fmin(f, x0, args=None, **kwargs):
    r = v'__wan_minimize(_bind(f, args), x0)'
    return __wan_arr(r.x)

fmin_powell = fmin

def minimize(f, x0, args=None, **kwargs):
    r = v'__wan_minimize(_bind(f, args), x0)'
    return OptimizeResult(__wan_arr(r.x), r.f, True)

class RootResults:
    def __init__(self, root, converged):
        self.root = root
        self.converged = converged

def brentq(f, a, b, args=None, **kwargs):
    f = _bind(f, args)
    fa = f(a)
    fb = f(b)
    if fa * fb > 0:
        raise ValueError("f(a) and f(b) must have different signs")
    for _ in range(200):
        m = (a + b) / 2
        fm = f(m)
        if fm == 0 or abs(b - a) < 1e-14:
            return m
        if fa * fm < 0:
            b = m
        else:
            a = m
            fa = fm
    return (a + b) / 2

bisect = brentq

def root_scalar(f, args=None, method=None, bracket=None, x0=None, x1=None, **kwargs):
    if bracket is not None:
        return RootResults(brentq(f, bracket[0], bracket[1], args), True)
    r = v'__wan_solve(_bind(f, args), x0)'
    return RootResults(r.x[0], r.ok)
