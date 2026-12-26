def OrderedDict(items=None):
    return dict(items) if items is not None else {}

def defaultdict(factory=None, items=None):
    store = v'{}'
    if items:
        v'Object.assign(store, __wan_merge(items))'
    store = v'ρσ_dict_methods(store)'
    return v'new Proxy(store, {get: function (t, k) { if (typeof k === "symbol" || k in t || !factory || String(k).slice(0, 2) === "__" || k === "jsmap" || k === "then") return t[k]; return t[k] = factory(); }})'

def Counter(items=None):
    counts = v'{}'
    for item in items or []:
        v'counts[item] = (counts[item] || 0) + 1'
    return v'ρσ_dict_methods(counts)'

def deque(items=None, maxlen=None):
    queue = list(items or [])
    v'queue.appendleft = function (x) { this.unshift(x); }; queue.popleft = function () { return this.shift(); }'
    return queue

def namedtuple(name, fields, **kwargs):
    if isinstance(fields, str):
        fields = fields.replace(",", " ").split()
    names = list(fields)
    def make(*args, **kw):
        values = [args[i] if i < len(args) else kw[names[i]] for i in range(len(names))]
        for i in range(len(names)):
            v'values[names[i]] = values[i]'
        return values
    return make
