#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    queue<int> q;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) q.push(i);
    vector<int> order;
    bool multi = false;
    while (!q.empty()) {
        if ((int)q.size() > 1) multi = true;
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int i = 0; i < (int)adj[u].size(); ++i) {
            int v = adj[u][i];
            if (--indeg[v] == 0) q.push(v);
        }
    }
    if ((int)order.size() != n) {
        cout << "CYCLE\n";
    } else if (multi) {
        cout << "MULTIPLE\n";
    } else {
        cout << "UNIQUE\n";
        for (int i = 0; i < n; ++i) {
            if (i) cout << ' ';
            cout << order[i];
        }
        cout << '\n';
    }
    return 0;
}
