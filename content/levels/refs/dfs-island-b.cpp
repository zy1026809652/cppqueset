#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<vector<int>> g(m, vector<int>(n));
    for (int i = 0; i < m; ++i)
        for (int j = 0; j < n; ++j) cin >> g[i][j];
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    int best = 0;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] != 1) continue;
            int area = 0;
            vector<pair<int, int>> st;
            st.push_back(make_pair(i, j));
            g[i][j] = 2;
            while (!st.empty()) {
                pair<int, int> cur = st.back(); st.pop_back();
                ++area;
                for (int d = 0; d < 4; ++d) {
                    int nx = cur.first + dx[d], ny = cur.second + dy[d];
                    if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                    if (g[nx][ny] != 1) continue;
                    g[nx][ny] = 2;
                    st.push_back(make_pair(nx, ny));
                }
            }
            if (area > best) best = area;
        }
    }
    cout << best << '\n';
    return 0;
}
