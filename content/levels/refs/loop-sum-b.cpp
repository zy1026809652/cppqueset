#include <bits/stdc++.h>
using namespace std;

int main() {
    long long l, r;
    cin >> l >> r;
    long long oddSum = 0, evenSum = 0;
    for (long long i = l; i <= r; ++i) {
        if (i % 2 == 0) evenSum += i;
        else oddSum += i;
    }
    cout << oddSum << ' ' << evenSum << '\n';
    return 0;
}
