#include <bits/stdc++.h>
using namespace std;

long long memo[55];

long long ways(int n) {
    if (n == 0) return 1;
    if (n < 0) return 0;
    if (memo[n] != 0) return memo[n];
    return memo[n] = ways(n - 1) + ways(n - 2) + ways(n - 3);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    cout << ways(n) << '\n';
    return 0;
}
