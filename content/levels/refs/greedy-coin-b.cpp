#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    const long long coin[6] = {100, 50, 20, 10, 5, 1};
    for (int i = 0; i < 6; ++i) {
        if (i) cout << ' ';
        cout << (n / coin[i]);
        n %= coin[i];
    }
    cout << '\n';
    return 0;
}
