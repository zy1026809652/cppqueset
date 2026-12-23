#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;

vector<long long> dijkstra(int n, int s, const vector<vector<pair<int, long long>>>& adj) {
    vector<long long> dist(n + 1, INF);
    priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<pair<long long, int>>> pq;
    dist[s] = 0;
    pq.push(make_pair(0, s));
    while (!pq.empty()) {
        pair<long long, int> cur = pq.top();
        pq.pop();
        if (cur.first > dist[cur.second]) continue;
        int u = cur.second;
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i].first;
            long long nd = cur.first + adj[u][i].second;
            if (nd < dist[v]) {
                dist[v] = nd;
                pq.push(make_pair(nd, v));
            }
        }
    }
    return dist;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, s, t, k;
    if (!(cin >> n >> m >> s >> t >> k)) return 0;
    vector<int> stops(k);
    for (int i = 0; i < k; ++i) cin >> stops[i];
    vector<vector<pair<int, long long>>> adj(n + 1), radj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
        radj[v].push_back(make_pair(u, w));
    }
    vector<long long> d1 = dijkstra(n, s, adj);
    vector<long long> d2 = dijkstra(n, t, radj);
    long long ans = INF;
    for (int i = 0; i < k; ++i) {
        int c = stops[i];
        if (d1[c] < INF / 2 && d2[c] < INF / 2 && d1[c] + d2[c] < ans) ans = d1[c] + d2[c];
    }
    if (ans >= INF / 2) cout << -1 << '\n';
    else cout << ans << '\n';
    return 0;
}
