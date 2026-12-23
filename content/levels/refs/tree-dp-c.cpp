#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<vector<pair<int, long long>>> g(n + 1);
    for (int i = 0; i < n - 1; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        g[u].push_back(make_pair(v, w));
        g[v].push_back(make_pair(u, w));
    }
    vector<int> par(n + 1, 0), order, st;
    st.push_back(1);
    par[1] = -1;
    while (!st.empty()) {
        int u = st.back();
        st.pop_back();
        order.push_back(u);
        for (int i = 0; i < (int)g[u].size(); ++i) {
            int v = g[u][i].first;
            if (v == par[u]) continue;
            par[v] = u;
            st.push_back(v);
        }
    }
    vector<long long> best(n + 1, 0);
    long long ans = 0;
    for (int i = (int)order.size() - 1; i >= 0; --i) {
        int u = order[i];
        long long mx1 = 0, mx2 = 0;
        for (int j = 0; j < (int)g[u].size(); ++j) {
            int v = g[u][j].first;
            if (v == par[u]) continue;
            long long cand = best[v] + g[u][j].second;
            if (cand > mx1) { mx2 = mx1; mx1 = cand; }
            else if (cand > mx2) { mx2 = cand; }
        }
        best[u] = mx1;
        if (mx1 + mx2 > ans) ans = mx1 + mx2;
    }
    cout << ans << '\n';
    return 0;
}
