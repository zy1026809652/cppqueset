#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<string> g(n);
    vector<vector<int>> dist(n, vector<int>(m, -1));
    queue<pair<int, int>> q;
    int grass = 0;
    for (int i = 0; i < n; ++i) {
        cin >> g[i];
        for (int j = 0; j < m; ++j) {
            if (g[i][j] == 'S') {
                dist[i][j] = 0;
                q.push(make_pair(i, j));
            } else if (g[i][j] == '.') {
                ++grass;
            }
        }
    }
    if (grass == 0) {
        cout << 0 << '\n';
        return 0;
    }
    const int dx[4] = {-1, 1, 0, 0};
    const int dy[4] = {0, 0, -1, 1};
    int burnt = 0, mx = 0;
    while (!q.empty()) {
        pair<int, int> cur = q.front(); q.pop();
        int x = cur.first, y = cur.second;
        for (int d = 0; d < 4; ++d) {
            int nx = x + dx[d], ny = y + dy[d];
            if (nx < 0 || nx >= n || ny < 0 || ny >= m) continue;
            if (g[nx][ny] != '.' || dist[nx][ny] != -1) continue;
            dist[nx][ny] = dist[x][y] + 1;
            ++burnt;
            if (dist[nx][ny] > mx) mx = dist[nx][ny];
            q.push(make_pair(nx, ny));
        }
    }
    cout << (burnt == grass ? mx : -1) << '\n';
    return 0;
}
