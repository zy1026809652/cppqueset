#include <bits/stdc++.h>
using namespace std;

int main() {
    long long x[3];
    cin >> x[0] >> x[1] >> x[2];
    sort(x, x + 3);
    long long a = x[0], b = x[1], c = x[2];
    if (a <= 0 || a + b <= c) {
        cout << "INVALID\n";
        return 0;
    }
    string side = (a == b && b == c) ? "EQUILATERAL"
                : (a == b || b == c) ? "ISOSCELES"
                : "SCALENE";
    long long lhs = a * a + b * b, rhs = c * c;
    string angle = (lhs == rhs) ? "RIGHT"
                 : (lhs > rhs) ? "ACUTE"
                 : "OBTUSE";
    cout << side << ' ' << angle << '\n';
    return 0;
}
