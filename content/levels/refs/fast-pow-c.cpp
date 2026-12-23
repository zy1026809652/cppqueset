#include <bits/stdc++.h>
using namespace std;

long long qpow(long long a, long long b, long long p) {
    long long ans = 1 % p;
    a %= p;
    while (b > 0) {
        if (b & 1) ans = ans * a % p;
        a = a * a % p;
        b >>= 1;
    }
    return ans;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b, c, d, p;
    cin >> a >> b >> c >> d >> p;
    long long res = (qpow(a, b, p) + qpow(c, d, p)) % p;
    cout << res << '\n';
    return 0;
}
