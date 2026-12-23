#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<long long> diff(n + 2, 0);
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    long long cur = 0, mn = LLONG_MAX;
    for (int i = 1; i <= n; ++i) {
        cur += diff[i];
        if (cur < mn) mn = cur;
    }
    cout << mn << '\n';
    return 0;
}
