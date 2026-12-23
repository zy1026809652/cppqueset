#include <bits/stdc++.h>
using namespace std;

int main() {
    int m, n;
    cin >> m >> n;
    vector<vector<int>> a(m, vector<int>(n));
    for (int i = 0; i < m; ++i)
        for (int j = 0; j < n; ++j) cin >> a[i][j];
    for (int j = 0; j < n; ++j) {
        for (int i = m - 1; i >= 0; --i) {
            if (i < m - 1) cout << ' ';
            cout << a[i][j];
        }
        cout << '\n';
    }
    return 0;
}
