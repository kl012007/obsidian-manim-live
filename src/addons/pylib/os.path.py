sep = "/"

def join(*parts):
    return "/".join([p.rstrip("/") for p in parts if p])

def basename(path):
    return path.split("/")[-1]

def dirname(path):
    return "/".join(path.split("/")[:-1])

def exists(path):
    return False

isfile = isdir = exists

def expanduser(path):
    return path

def abspath(path):
    return path

realpath = normpath = abspath

def splitext(path):
    dot = path.rfind(".")
    return (path, "") if dot < 0 else (path[:dot], path[dot:])
