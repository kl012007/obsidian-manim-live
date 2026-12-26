def itemgetter(key):
    return lambda x: x[key]

def attrgetter(name):
    return lambda x: getattr(x, name)

def add(a, b):
    return a + b

def sub(a, b):
    return a - b

def mul(a, b):
    return a * b

def truediv(a, b):
    return a / b

def neg(a):
    return -a
