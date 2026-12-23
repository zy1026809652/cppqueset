#include <bits/stdc++.h>
using namespace std;

int main() {
    int m, n;
    cin >> m >> n;
    vector<vector<int>> a(m, vector<int>(n));
    vector<int> rowMax(m, -2000000000), colMin(n, 2000000000);
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            cin >> a[i][j];
            rowMax[i] = max(rowMax[i], a[i][j]);
            colMin[j] = min(colMin[j], a[i][j]);
        }
    }
    bool found = false;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (a[i][j] == rowMax[i] && a[i][j] == colMin[j]) {
                cout << (i + 1) << ' ' << (j + 1) << ' ' << a[i][j] << '\n';
                found = true;
            }
        }
    }
    if (!found) cout << "NONE\n";
    return 0;
}
