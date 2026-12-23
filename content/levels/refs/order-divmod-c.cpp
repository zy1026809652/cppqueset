#include <bits/stdc++.h>
using namespace std;

int main() {
    long long n;
    cin >> n;
    if (n == 0) {
        cout << "1 0 0 0\n";
        return 0;
    }
    long long len = 0, sum = 0, sq = 0, rev = 0;
    while (n > 0) {
        long long d = n % 10;
        len++;
        sum += d;
        sq += d * d;
        rev = rev * 10 + d;
        n /= 10;
    }
    cout << len << ' ' << sum << ' ' << sq << ' ' << rev << '\n';
    return 0;
}
