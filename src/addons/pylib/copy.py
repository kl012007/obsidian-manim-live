def copy(x):
    return x.copy() if hasattr(x, "copy") else x

def deepcopy(x, memo=None):
    return __wan_deepcopy(x, memo)
