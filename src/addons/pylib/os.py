from os import path
name = "posix"
sep = "/"
environ = {}

def getcwd():
    return "/"

def getenv(key, default=None):
    return default

def listdir(where=None):
    return []

def makedirs(*args, **kwargs):
    pass
