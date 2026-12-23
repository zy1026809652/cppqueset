#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    unsigned long long n;
    cin >> n;
    int cnt = 0;
    while (n > 0) {
        n &= (n - 1);
        ++cnt;
    }
    cout << cnt << '\n';
    return 0;
}
