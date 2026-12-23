#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    int ans = n / 100 + (n / 10) % 10 + n % 10;
    cout << ans << '\n';
    return 0;
}
