class NetworkXError(Exception):
    pass

def _view(items, attrs, edges):
    def data(key=True, default=None):
        rows = edges if edges else [[n, attrs(n)] for n in items]
        out = []
        for row in rows:
            extra = row[len(row) - 1]
            extra = extra if key is True else extra.get(key, default)
            out.append((row[0], row[1], extra) if edges else (row[0], extra))
        return out
    v'var view = function (o) { return o && o.data ? data() : items; }'
    v'return new Proxy(view, {get: function (f, k) { if (k === "data") return data; var x = items[k]; return typeof x === "function" ? x.bind(items) : x; }, has: function (f, k) { return k in items; }})'

class Graph:
    directed = False

    def __init__(self, data=None, **attr):
        self._nodes = []
        self._attrs = v'new Map()'
        self._edges = []
        if data is not None:
            for item in (data.edges if hasattr(data, "edges") else data):
                self.add_edge(item[0], item[1])

    def add_node(self, node, **attr):
        if node not in self._nodes:
            self._nodes.append(node)
        v'this._attrs.set(node, __wan_merge(this._attrs.get(node), attr))'

    def add_nodes_from(self, nodes, **attr):
        for node in nodes:
            self.add_node(node)

    def add_edge(self, u, v_, **attr):
        self.add_node(u)
        self.add_node(v_)
        if not self.has_edge(u, v_):
            self._edges.append((u, v_, attr))

    def add_edges_from(self, edges, **attr):
        for e in edges:
            self.add_edge(e[0], e[1])

    def has_edge(self, u, w):
        for e in self._edges:
            if (e[0] == u and e[1] == w) or (not self.directed and e[0] == w and e[1] == u):
                return True
        return False

    def has_node(self, node):
        return node in self._nodes

    def remove_node(self, node):
        self._nodes = [n for n in self._nodes if n != node]
        self._edges = [e for e in self._edges if e[0] != node and e[1] != node]

    def remove_edge(self, u, w):
        self._edges = [e for e in self._edges if not ((e[0] == u and e[1] == w) or (not self.directed and e[0] == w and e[1] == u))]

    def add_weighted_edges_from(self, edges, weight="weight"):
        for e in edges:
            self.add_edge(e[0], e[1])
            for own in self._edges:
                if own[0] == e[0] and own[1] == e[1]:
                    own[2][weight] = e[2]

    # networkx allows both g.nodes and g.nodes(), so these are lists that can be called.
    @property
    def nodes(self):
        attrs = self._attrs
        return _view(list(self._nodes), lambda n: v'attrs.get(n)', False)

    @property
    def edges(self):
        all_edges = self._edges
        return _view([(e[0], e[1]) for e in all_edges], None, all_edges)

    def neighbors(self, node):
        out = [e[1] for e in self._edges if e[0] == node]
        if not self.directed:
            out = out + [e[0] for e in self._edges if e[1] == node]
        return out

    def successors(self, node):
        return [e[1] for e in self._edges if e[0] == node]

    def predecessors(self, node):
        return [e[0] for e in self._edges if e[1] == node]

    def in_degree(self, node):
        return len(self.predecessors(node))

    def out_degree(self, node):
        return len(self.successors(node))

    def degree(self, node):
        return len([e for e in self._edges if e[0] == node]) + len([e for e in self._edges if e[1] == node])

    def number_of_nodes(self):
        return len(self._nodes)

    def number_of_edges(self):
        return len(self._edges)

class DiGraph(Graph):
    directed = True

def topological_sort(g):
    left = g.nodes
    edges = g.edges
    out = []
    while len(left) > 0:
        free = [n for n in left if len([e for e in edges if e[1] == n]) == 0]
        if len(free) == 0:
            raise NetworkXError("Graph contains a cycle")
        node = free[0]
        out.append(node)
        left = [n for n in left if n != node]
        edges = [e for e in edges if e[0] != node]
    return out
