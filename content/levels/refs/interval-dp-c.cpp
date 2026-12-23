#include <bits/stdc++.h>
using namespace std;

const long long INF = (long long)4e18;
long long a[205], sum[205], dpMin[205][205], dpMax[205][205];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    for (int i = 1; i <= n; ++i) {
        cin >> a[i];
        a[i + n] = a[i];
    }
    if (n == 1) {
        cout << "0 0\n";
        return 0;
    }
    int m = 2 * n;
    for (int i = 1; i <= m; ++i) sum[i] = sum[i - 1] + a[i];
    for (int len = 2; len <= n; ++len) {
        for (int i = 1; i + len - 1 <= m; ++i) {
            int j = i + len - 1;
            dpMin[i][j] = INF;
            dpMax[i][j] = 0;
            long long w = sum[j] - sum[i - 1];
            for (int k = i; k < j; ++k) {
                long long mn = dpMin[i][k] + dpMin[k + 1][j] + w;
                long long mx = dpMax[i][k] + dpMax[k + 1][j] + w;
                if (mn < dpMin[i][j]) dpMin[i][j] = mn;
                if (mx > dpMax[i][j]) dpMax[i][j] = mx;
            }
        }
    }
    long long ansMin = INF, ansMax = 0;
    for (int i = 1; i <= n; ++i) {
        if (dpMin[i][i + n - 1] < ansMin) ansMin = dpMin[i][i + n - 1];
        if (dpMax[i][i + n - 1] > ansMax) ansMax = dpMax[i][i + n - 1];
    }
    cout << ansMin << ' ' << ansMax << '\n';
    return 0;
}
