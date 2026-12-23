#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;
    int d1 = n / 10000;
    int d2 = (n / 1000) % 10;
    int d3 = (n / 100) % 10;
    int d4 = (n / 10) % 10;
    int d5 = n % 10;
    int rev = d5 * 10000 + d4 * 1000 + d3 * 100 + d2 * 10 + d1;
    cout << d1 << ' ' << d2 << ' ' << d3 << ' ' << d4 << ' ' << d5 << '\n';
    cout << rev << '\n';
    return 0;
}
