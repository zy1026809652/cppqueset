#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<string> g(m);
    for (int i = 0; i < m; ++i) cin >> g[i];
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    auto flood = [&](int sx, int sy) {
        vector<pair<int, int>> st;
        st.push_back(make_pair(sx, sy));
        g[sx][sy] = '2';
        while (!st.empty()) {
            pair<int, int> cur = st.back(); st.pop_back();
            for (int d = 0; d < 4; ++d) {
                int nx = cur.first + dx[d], ny = cur.second + dy[d];
                if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                if (g[nx][ny] != '0') continue;
                g[nx][ny] = '2';
                st.push_back(make_pair(nx, ny));
            }
        }
    };
    for (int i = 0; i < m; ++i) {
        if (g[i][0] == '0') flood(i, 0);
        if (g[i][n - 1] == '0') flood(i, n - 1);
    }
    for (int j = 0; j < n; ++j) {
        if (g[0][j] == '0') flood(0, j);
        if (g[m - 1][j] == '0') flood(m - 1, j);
    }
    int lakes = 0;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] == '0') {
                ++lakes;
                flood(i, j);
            }
        }
    }
    cout << lakes << '\n';
    return 0;
}
