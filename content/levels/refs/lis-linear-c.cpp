#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    if (!(cin >> n)) return 0;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    vector<int> L(n, 1), R(n, 1);
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < i; ++j)
            if (a[j] < a[i] && L[j] + 1 > L[i]) L[i] = L[j] + 1;
    for (int i = n - 1; i >= 0; --i)
        for (int j = n - 1; j > i; --j)
            if (a[j] < a[i] && R[j] + 1 > R[i]) R[i] = R[j] + 1;
    int ans = 0;
    for (int i = 0; i < n; ++i)
        if (L[i] + R[i] - 1 > ans) ans = L[i] + R[i] - 1;
    cout << ans << '\n';
    return 0;
}
