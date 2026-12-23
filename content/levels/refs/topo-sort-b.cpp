#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0), sem(n + 1, 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    queue<int> q;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) q.push(i);
    int cnt = 0;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        ++cnt;
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            if (sem[u] + 1 > sem[v]) sem[v] = sem[u] + 1;
            if (--indeg[v] == 0) q.push(v);
        }
    }
    if (cnt != n) {
        cout << -1 << '\n';
        return 0;
    }
    for (int i = 1; i <= n; ++i) {
        if (i > 1) cout << ' ';
        cout << sem[i];
    }
    cout << '\n';
    return 0;
}
