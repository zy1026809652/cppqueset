#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b;
    cin >> a >> b;
    long long ans = 1;
    a %= 10;
    while (b > 0) {
        if (b & 1) ans = ans * a % 10;
        a = a * a % 10;
        b >>= 1;
    }
    cout << ans << '\n';
    return 0;
}
