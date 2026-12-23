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
    long long ans = 0;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s < t) {
            ++i;
        } else if (s > t) {
            --j;
        } else {
            if (a[i] == a[j]) {
                long long cnt = j - i + 1;
                ans += cnt * (cnt - 1) / 2;
                break;
            }
            long long cl = 1, cr = 1;
            while (i + 1 < j && a[i + 1] == a[i]) { ++i; ++cl; }
            while (j - 1 > i && a[j - 1] == a[j]) { --j; ++cr; }
            ans += cl * cr;
            ++i;
            --j;
        }
    }
    cout << ans << '\n';
    return 0;
}
