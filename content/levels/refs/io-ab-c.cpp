#include <bits/stdc++.h>
using namespace std;

int main() {
    long long a, b, c, d;
    cin >> a >> b >> c >> d;
    long long r1 = (a + b) * (c - d);
    long long r2 = a * d + b * c;
    cout << r1 << ' ' << r2 << '\n';
    return 0;
}
