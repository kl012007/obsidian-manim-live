pi = 3.141592653589793
e = 2.718281828459045
tau = 6.283185307179586

# Real arguments only: most addons that import cmath use it in place of math.
def _real(f, x):
    if v'typeof x !== "number"':
        raise NotImplementedError("cmath only handles real numbers here")
    return f(x)

def sqrt(x):
    return _real(v'Math.sqrt', x)

def exp(x):
    return _real(v'Math.exp', x)

def sin(x):
    return _real(v'Math.sin', x)

def cos(x):
    return _real(v'Math.cos', x)

def tan(x):
    return _real(v'Math.tan', x)

def log(x):
    return _real(v'Math.log', x)

def phase(z):
    return v'Math.atan2(z.im === undefined ? 0 : z.im, z.re === undefined ? z : z.re)'

def polar(z):
    return (abs(z), phase(z))
