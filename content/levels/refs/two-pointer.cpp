#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long t;
    cin >> n >> t;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int i = 0, j = n - 1;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s == t) {
            cout << "YES " << (i + 1) << ' ' << (j + 1) << '\n';
            return 0;
        } else if (s < t) {
            ++i;
        } else {
            --j;
        }
    }
    cout << "NO\n";
    return 0;
}
