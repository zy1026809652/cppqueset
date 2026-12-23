#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<vector<int>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
    }
    for (int i = 1; i <= n; ++i) {
        if (adj[i].empty()) {
            cout << "none\n";
        } else {
            for (size_t k = 0; k < adj[i].size(); ++k) {
                if (k) cout << ' ';
                cout << adj[i][k];
            }
            cout << '\n';
        }
    }
    return 0;
}
