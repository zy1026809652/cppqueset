#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double x1, y1, x2, y2;
    cin >> x1 >> y1 >> x2 >> y2;
    double dx = x1 - x2, dy = y1 - y2;
    double d = sqrt(dx * dx + dy * dy);
    cout << fixed << setprecision(2) << d << '\n';
    return 0;
}
