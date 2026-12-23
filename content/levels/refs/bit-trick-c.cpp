#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<unsigned int> a(n);
    unsigned int x = 0;
    for (int i = 0; i < n; ++i) {
        cin >> a[i];
        x ^= a[i];
    }
    unsigned int diff = x & (~x + 1);
    unsigned int u = 0, v = 0;
    for (int i = 0; i < n; ++i) {
        if (a[i] & diff) u ^= a[i];
        else v ^= a[i];
    }
    if (u > v) swap(u, v);
    cout << u << ' ' << v << '\n';
    return 0;
}
