#include <bits/stdc++.h>
using namespace std;

long long memo[55];

long long fib(int n) {
    if (n <= 2) return 1;
    if (memo[n] != 0) return memo[n];
    return memo[n] = fib(n - 1) + fib(n - 2);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    long long s = 0;
    for (int i = 1; i <= n; ++i) s += fib(i);
    cout << s << '\n';
    return 0;
}
