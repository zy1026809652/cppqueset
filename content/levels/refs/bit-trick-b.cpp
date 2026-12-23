#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q;
    cin >> q;
    while (q--) {
        unsigned long long n;
        cin >> n;
        unsigned long long lb = (n == 0 ? 0 : (n & (~n + 1)));
        bool isPow2 = (n > 0 && (n & (n - 1)) == 0);
        cout << lb << ' ' << (isPow2 ? "YES" : "NO") << '\n';
    }
    return 0;
}
