#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<long long> a(n + 1, 0), diff(n + 2, 0);
    for (int i = 1; i <= n; ++i) cin >> a[i];
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    long long add = 0, mn = LLONG_MAX, mx = LLONG_MIN;
    for (int i = 1; i <= n; ++i) {
        add += diff[i];
        long long val = a[i] + add;
        if (val < mn) mn = val;
        if (val > mx) mx = val;
    }
    cout << mn << ' ' << mx << '\n';
    return 0;
}
