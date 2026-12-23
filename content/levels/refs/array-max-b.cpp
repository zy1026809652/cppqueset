#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long mx = a[0], mn = a[0];
    for (int i = 1; i < n; ++i) {
        if (a[i] > mx) mx = a[i];
        if (a[i] < mn) mn = a[i];
    }
    int cmx = 0, cmn = 0;
    for (int i = 0; i < n; ++i) {
        if (a[i] == mx) cmx++;
        if (a[i] == mn) cmn++;
    }
    cout << (mx - mn) << ' ' << cmx << ' ' << cmn << '\n';
    return 0;
}
