#include <bits/stdc++.h>
using namespace std;

long long gcdll(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long p, q;
    cin >> p >> q;
    long long g = gcdll(p, q);
    cout << (p / g) << ' ' << (q / g) << '\n';
    return 0;
}
