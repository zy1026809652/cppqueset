#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> c(n + 1), dp0(n + 1, 0), dp1(n + 1, 0);
    for (int i = 1; i <= n; ++i) cin >> c[i];
    vector<vector<int>> g(n + 1);
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        cin >> u >> v;
        g[u].push_back(v);
        g[v].push_back(u);
    }
    vector<int> par(n + 1, 0), order, st;
    st.push_back(1);
    par[1] = -1;
    while (!st.empty()) {
        int u = st.back();
        st.pop_back();
        order.push_back(u);
        for (int i = 0; i < (int)g[u].size(); ++i) {
            int v = g[u][i];
            if (v == par[u]) continue;
            par[v] = u;
            st.push_back(v);
        }
    }
    for (int i = (int)order.size() - 1; i >= 0; --i) {
        int u = order[i];
        dp0[u] = 0;
        dp1[u] = c[u];
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j];
            if (v == par[u]) continue;
            dp0[u] += dp1[v];
            dp1[u] += min(dp0[v], dp1[v]);
        }
    }
    cout << min(dp0[1], dp1[1]) << '\n';
    return 0;
}
