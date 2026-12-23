#include <bits/stdc++.h>
using namespace std;

long long minPrimeFactor(long long n) {
    if (n % 2 == 0) return 2;
    for (long long i = 3; i * i <= n; i += 2) {
        if (n % i == 0) return i;
    }
    return n;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    cout << minPrimeFactor(n) << '\n';
    return 0;
}
