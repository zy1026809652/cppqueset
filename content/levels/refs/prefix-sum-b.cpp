#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, q;
    cin >> n >> m >> q;
    vector<long long> diff(n + 2, 0);
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    vector<long long> a(n + 1, 0);
    for (int i = 1; i <= n; ++i) a[i] = a[i - 1] + diff[i];
    for (int i = 0; i < q; ++i) {
        int idx;
        cin >> idx;
        cout << a[idx] << '\n';
    }
    return 0;
}
