#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

struct Node {
    long long d;
    int e, u;
    bool operator>(const Node& o) const {
        if (d != o.d) return d > o.d;
        return e > o.e;
    }
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s, t;
    if (!(cin >> n >> m >> s >> t)) return 0;
    vector<vector<pair<int, long long>>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
    }
    vector<long long> dist(n + 1, INF);
    vector<int> edges(n + 1, 1e9);
    priority_queue<Node, vector<Node>, greater<Node>> pq;
    dist[s] = 0;
    edges[s] = 0;
    pq.push(Node{0, 0, s});
    while (!pq.empty()) {
        Node cur = pq.top();
        pq.pop();
        if (cur.d > dist[cur.u] || (cur.d == dist[cur.u] && cur.e > edges[cur.u])) continue;
        for (int i = 0; i < (int)adj[cur.u].size(); ++i) {
            int v = adj[cur.u][i].first;
            long long nd = cur.d + adj[cur.u][i].second;
            int ne = cur.e + 1;
            if (nd < dist[v] || (nd == dist[v] && ne < edges[v])) {
                dist[v] = nd;
                edges[v] = ne;
                pq.push(Node{nd, ne, v});
            }
        }
    }
    if (dist[t] >= INF / 2) cout << -1 << '\n';
    else cout << dist[t] << ' ' << edges[t] << '\n';
    return 0;
}
