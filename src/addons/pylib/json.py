def loads(text):
    return v'JSON.parse(text)'

def dumps(value, **kwargs):
    return v'JSON.stringify(value, null, kwargs.indent || undefined)'
