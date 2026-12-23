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
    bool found = false;
    long long best = 0;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s <= t) {
            if (!found || s > best) {
                best = s;
                found = true;
            }
            ++i;
        } else {
            --j;
        }
    }
    if (!found) cout << "NONE\n";
    else cout << best << '\n';
    return 0;
}
